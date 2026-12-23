from datetime import date

from sqlalchemy.orm import Session

from app.models import Goal, User
from app.repositories.goal_repository import get_company
from app.schemas.goal import GoalCreate


def get_owned_goal(
    db: Session,
    user: User,
    goal_id: int,
) -> Goal:
    if user.role != "cliente":
        raise PermissionError(
            "Somente clientes podem alterar metas."
        )

    goal = db.get(Goal, goal_id)

    if goal is None:
        raise LookupError("Meta não encontrada.")

    company = get_company(db, goal.company_id)

    if company is None or company.owner_id != user.id:
        raise LookupError("Meta não encontrada.")

    return goal


def update_goal(
    db: Session,
    user: User,
    goal_id: int,
    data: GoalCreate,
) -> Goal:
    goal = get_owned_goal(db, user, goal_id)

    if data.company_id != goal.company_id:
        raise PermissionError(
            "Não é permitido transferir a meta."
        )

    title = data.title.strip()

    if not title:
        raise ValueError("Informe o nome da meta.")

    if data.deadline < date.today() and data.deadline != goal.deadline:
        raise ValueError(
            "O novo prazo precisa ser hoje ou uma data futura."
        )

    goal.title = title
    goal.target_amount = data.target_amount
    goal.saved_amount = data.saved_amount
    goal.deadline = data.deadline

    db.commit()
    db.refresh(goal)

    return goal


def delete_goal(
    db: Session,
    user: User,
    goal_id: int,
) -> None:
    goal = get_owned_goal(db, user, goal_id)

    db.delete(goal)
    db.commit()