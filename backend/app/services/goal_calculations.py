from datetime import date
from decimal import Decimal, ROUND_HALF_UP


def calculate_goal_progress(
    target_amount: Decimal,
    saved_amount: Decimal,
    deadline: date,
    today: date | None = None,
) -> dict[str, Decimal | int | None]:
    today = today or date.today()
    remaining = max(target_amount - saved_amount, Decimal("0.00"))

    month_difference = (
        (deadline.year - today.year) * 12
        + deadline.month
        - today.month
    )

    if deadline < today:
        months_remaining = 0
    else:
        # Conta o mês atual como uma oportunidade de contribuição.
        months_remaining = max(month_difference, 1)

    if remaining == 0:
        monthly_saving = Decimal("0.00")
    elif months_remaining == 0:
        monthly_saving = None
    else:
        monthly_saving = (remaining / Decimal(months_remaining)).quantize(
            Decimal("0.01"),
            rounding=ROUND_HALF_UP,
        )

    progress_percent = min(
        (saved_amount / target_amount * 100).quantize(
            Decimal("0.1"),
            rounding=ROUND_HALF_UP,
        ),
        Decimal("100.0"),
    )

    return {
        "remaining_amount": remaining,
        "months_remaining": months_remaining,
        "monthly_saving": monthly_saving,
        "progress_percent": progress_percent,
    }