from datetime import date

from sqlalchemy.orm import Session

from app.models import Goal, User
from app.repositories.goal_repository import (
    add_goal,
    get_company,
    list_goals_for_advisor,
    list_goals_for_client,
)
from app.schemas.goal import GoalCreate
from app.services.goal_calculations import calculate_goal_progress


def create_goal(
    db: Session,
    data: GoalCreate,
    current_user: User,
) -> Goal:
    if current_user.role != "cliente":
        raise PermissionError("Somente clientes podem criar metas.")

    company = get_company(db, data.company_id)
    if company is None:
        raise LookupError("A empresa não foi encontrada.")
    if company.owner_id != current_user.id:
        raise PermissionError("Você só pode criar metas para sua empresa.")
    if data.deadline < date.today():
        raise ValueError("O prazo da meta precisa ser hoje ou uma data futura.")

    goal = Goal(**data.model_dump())
    return add_goal(db, goal)


def list_goals(
    db: Session,
    current_user: User,
) -> list[dict]:
    if current_user.role == "cliente":
        goals = list_goals_for_client(db, current_user.id)
    elif current_user.role == "consultor":
        goals = list_goals_for_advisor(db, current_user.id)
    else:
        raise PermissionError("Perfil sem acesso às metas.")

    results = []
    for goal in goals:
        progress = calculate_goal_progress(
            goal.target_amount,
            goal.saved_amount,
            goal.deadline,
        )
        results.append(
            {
                "id": goal.id,
                "company_id": goal.company_id,
                "title": goal.title,
                "target_amount": goal.target_amount,
                "saved_amount": goal.saved_amount,
                "deadline": goal.deadline,
                **progress,
                "explanation": (
                    "Estimativa simples: valor restante dividido pelos "
                    "meses até o prazo. Não é uma garantia de resultado."
                ),
            }
        )

    return results