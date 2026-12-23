import re

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import AdvisorAssignment, Company, User
from app.models.connection import Connection, ConnectionMessage
from app.models.onboarding import CompanyDetails
from app.models.connection import utc_now


class ConnectionError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code


def assignment_for(db, company_id, advisor_id):
    return db.scalar(
        select(AdvisorAssignment).where(
            AdvisorAssignment.company_id == company_id,
            AdvisorAssignment.advisor_id == advisor_id,
        )
    )


def get_participants(db, company_id, advisor_id):
    company = db.get(Company, company_id)
    advisor = db.get(User, advisor_id)

    if company is None or advisor is None:
        raise ConnectionError(404, "Participantes não encontrados.")

    if advisor.role != "consultor":
        raise ConnectionError(422, "O usuário não é consultor.")

    return company, advisor


def check_participant(user, company, advisor):
    allowed = (
        user.role == "cliente"
        and company.owner_id == user.id
    ) or (
        user.role == "consultor"
        and advisor.id == user.id
    )

    if not allowed:
        raise ConnectionError(404, "Conversa não encontrada.")


def effective_status(connection, assignment):
    if connection.status == "aceita":
        if assignment and assignment.status == "ativo":
            return "aceita"
        return "encerrada"

    return connection.status


def serialize_connection(db, connection, user):
    company, advisor = get_participants(
        db,
        connection.company_id,
        connection.advisor_id,
    )

    assignment = assignment_for(
        db,
        company.id,
        advisor.id,
    )

    status = effective_status(connection, assignment)

    return {
        "id": connection.id,
        "assignment_id": assignment.id if assignment else None,
        "company_id": company.id,
        "company_name": company.name,
        "advisor_id": advisor.id,
        "advisor_name": advisor.name,
        "initiator_role": connection.initiator_role,
        "status": status,
        "can_respond": (
            status == "pendente"
            and user.role != connection.initiator_role
        ),
        "can_message": status in ("pendente", "aceita"),
    }


def save_changes(db):
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise ConnectionError(
            409,
            "A conexão já existe. Atualize a lista.",
        ) from error


def search_directory(db, user, query):
    query = query.strip()

    if len(query) < 2:
        return []

    if user.role == "consultor":
        normalized = re.sub(r"[./\-\s]", "", query).upper()

        conditions = [
            func.lower(Company.name).contains(
                query.lower(),
                autoescape=True,
            ),
            func.lower(CompanyDetails.legal_name).contains(
                query.lower(),
                autoescape=True,
            ),
        ]

        if any(char.isdigit() for char in normalized):
            conditions.append(
                func.upper(CompanyDetails.cnpj).contains(
                    normalized,
                    autoescape=True,
                )
            )

        statement = (
            select(Company, CompanyDetails)
            .outerjoin(
                CompanyDetails,
                CompanyDetails.company_id == Company.id,
            )
            .where(or_(*conditions))
            .order_by(Company.name)
            .limit(20)
        )

        return [
            {
                "id": company.id,
                "name": company.name,
                "cnpj": details.cnpj if details else None,
            }
            for company, details in db.execute(statement)
        ]

    if user.role == "cliente":
        statement = (
            select(User)
            .where(
                User.role == "consultor",
                func.lower(User.name).contains(
                    query.lower(),
                    autoescape=True,
                ),
            )
            .order_by(User.name)
            .limit(20)
        )

        return [
            {"id": advisor.id, "name": advisor.name}
            for advisor in db.scalars(statement)
        ]

    raise ConnectionError(403, "Perfil sem acesso.")


def request_connection(db, user, company_id, advisor_id):
    company, advisor = get_participants(
        db,
        company_id,
        advisor_id,
    )

    check_participant(user, company, advisor)

    assignment = assignment_for(db, company_id, advisor_id)

    connection = db.scalar(
        select(Connection).where(
            Connection.company_id == company_id,
            Connection.advisor_id == advisor_id,
        )
    )

    if connection:
        status = effective_status(connection, assignment)

        if status in ("pendente", "aceita"):
            raise ConnectionError(
                409,
                "Já existe uma solicitação ou vínculo ativo.",
            )

        connection.status = "pendente"
        connection.initiator_role = user.role
        connection.created_at = utc_now()

    else:
        connection = Connection(
            company_id=company_id,
            advisor_id=advisor_id,
            initiator_role=user.role,
            status=(
                "aceita"
                if assignment and assignment.status == "ativo"
                else "pendente"
            ),
        )

        db.add(connection)

    save_changes(db)
    db.refresh(connection)

    return serialize_connection(db, connection, user)


def get_connection(db, user, connection_id):
    connection = db.get(Connection, connection_id)

    if connection is None:
        raise ConnectionError(404, "Conexão não encontrada.")

    company, advisor = get_participants(
        db,
        connection.company_id,
        connection.advisor_id,
    )

    check_participant(user, company, advisor)

    return connection


def list_connections(db, user):
    if user.role == "cliente":
        statement = (
            select(Connection)
            .join(Company, Company.id == Connection.company_id)
            .where(Company.owner_id == user.id)
        )

        assignments_query = (
            select(AdvisorAssignment)
            .join(
                Company,
                Company.id == AdvisorAssignment.company_id,
            )
            .where(
                Company.owner_id == user.id,
                AdvisorAssignment.status == "ativo",
            )
        )

    elif user.role == "consultor":
        statement = select(Connection).where(
            Connection.advisor_id == user.id
        )

        assignments_query = select(AdvisorAssignment).where(
            AdvisorAssignment.advisor_id == user.id,
            AdvisorAssignment.status == "ativo",
        )

    else:
        raise ConnectionError(403, "Perfil sem acesso.")

    connections = db.scalars(
        statement.order_by(Connection.created_at.desc())
    ).all()

    result = [
        serialize_connection(db, connection, user)
        for connection in connections
    ]

    known_pairs = {
        (item["company_id"], item["advisor_id"])
        for item in result
    }

    for assignment in db.scalars(assignments_query):
        pair = (assignment.company_id, assignment.advisor_id)

        if pair in known_pairs:
            continue

        company, advisor = get_participants(db, *pair)

        result.append({
            "id": None,
            "assignment_id": assignment.id,
            "company_id": company.id,
            "company_name": company.name,
            "advisor_id": advisor.id,
            "advisor_name": advisor.name,
            "initiator_role": None,
            "status": "aceita",
            "can_respond": False,
            "can_message": True,
        })

    return result


def respond_connection(db, user, connection_id, accept):
    connection = get_connection(db, user, connection_id)

    if user.role == connection.initiator_role:
        raise ConnectionError(
            403,
            "A outra parte precisa responder à solicitação.",
        )

    if connection.status != "pendente":
        raise ConnectionError(409, "Solicitação já respondida.")

    # Atualização condicional evita duas respostas simultâneas.
    from sqlalchemy import update

    changed = db.execute(
        update(Connection)
        .where(
            Connection.id == connection_id,
            Connection.status == "pendente",
        )
        .values(status="aceita" if accept else "recusada")
        .execution_options(synchronize_session=False)
    )

    if changed.rowcount != 1:
        db.rollback()
        raise ConnectionError(409, "Solicitação já respondida.")

    if accept:
        assignment = assignment_for(
            db,
            connection.company_id,
            connection.advisor_id,
        )

        if assignment:
            assignment.status = "ativo"
        else:
            db.add(AdvisorAssignment(
                company_id=connection.company_id,
                advisor_id=connection.advisor_id,
                status="ativo",
            ))

    save_changes(db)
    db.refresh(connection)

    return serialize_connection(db, connection, user)


def open_existing_thread(db, user, assignment_id):
    assignment = db.get(AdvisorAssignment, assignment_id)

    if assignment is None or assignment.status != "ativo":
        raise ConnectionError(404, "Vínculo ativo não encontrado.")

    company, advisor = get_participants(
        db,
        assignment.company_id,
        assignment.advisor_id,
    )

    check_participant(user, company, advisor)

    connection = db.scalar(
        select(Connection).where(
            Connection.company_id == company.id,
            Connection.advisor_id == advisor.id,
        )
    )

    if connection is None:
        connection = Connection(
            company_id=company.id,
            advisor_id=advisor.id,
            initiator_role=user.role,
            status="aceita",
        )

        db.add(connection)
        save_changes(db)
        db.refresh(connection)

    return serialize_connection(db, connection, user)


def read_messages(db, user, connection_id):
    get_connection(db, user, connection_id)

    statement = (
        select(ConnectionMessage)
        .where(ConnectionMessage.connection_id == connection_id)
        .order_by(ConnectionMessage.id.desc())
        .limit(100)
    )

    messages = list(db.scalars(statement))
    messages.reverse()

    return [
        {
            "id": message.id,
            "sender_id": message.sender_id,
            "body": message.body,
            "created_at": message.created_at.isoformat() + "Z",
        }
        for message in messages
    ]


def send_message(db, user, connection_id, body):
    connection = get_connection(db, user, connection_id)

    assignment = assignment_for(
        db,
        connection.company_id,
        connection.advisor_id,
    )

    if effective_status(connection, assignment) not in (
        "pendente",
        "aceita",
    ):
        raise ConnectionError(
            409,
            "Esta conversa está encerrada para novos envios.",
        )

    body = body.strip()

    if not body or len(body) > 2000:
        raise ConnectionError(
            422,
            "Escreva uma mensagem de até 2.000 caracteres.",
        )

    db.add(ConnectionMessage(
        connection_id=connection.id,
        sender_id=user.id,
        body=body,
    ))

    save_changes(db)