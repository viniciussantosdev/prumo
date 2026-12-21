from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AdvisorAssignment, Company, Goal


def get_company(db: Session, company_id: int) -> Company | None:
    return db.get(Company, company_id)


def add_goal(db: Session, goal: Goal) -> Goal:
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return goal


def list_goals_for_client(db: Session, user_id: int) -> list[Goal]:
    query = (
        select(Goal)
        .join(Company, Goal.company_id == Company.id)
        .where(Company.owner_id == user_id)
        .order_by(Goal.deadline, Goal.id)
    )
    return list(db.scalars(query).all())


def list_goals_for_advisor(db: Session, user_id: int) -> list[Goal]:
    query = (
        select(Goal)
        .join(Company, Goal.company_id == Company.id)
        .join(
            AdvisorAssignment,
            AdvisorAssignment.company_id == Company.id,
        )
        .where(
            AdvisorAssignment.advisor_id == user_id,
            AdvisorAssignment.status == "ativo",
        )
        .order_by(Company.id, Goal.deadline, Goal.id)
    )
    return list(db.scalars(query).all())