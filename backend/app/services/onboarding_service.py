import base64
import binascii
from io import BytesIO

from PIL import Image, UnidentifiedImageError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import verify_password
from app.models import Company, User
from app.models.onboarding import (
    AdvisorProfile,
    CompanyDetails,
    CompanyPhoto,
)
from app.schemas.onboarding import (
    AdvisorProfileRead,
    AdvisorProfileWrite,
    CompanyProfileRead,
    CompanyProfileWrite,
    PhotoUpdate,
)


class ProfileConflictError(Exception):
    pass


class PasswordRequiredError(Exception):
    pass


def normalize_profile_photo(encoded: str) -> bytes:
    try:
        raw = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error) as error:
        raise ValueError("Arquivo de imagem inválido.") from error

    if len(raw) > 2 * 1024 * 1024:
        raise ValueError("A imagem deve ter até 2 MB.")

    try:
        with Image.open(BytesIO(raw)) as image:
            if image.format not in {"JPEG", "PNG"}:
                raise ValueError("Envie uma imagem JPG ou PNG.")

            if image.width * image.height > 16_000_000:
                raise ValueError(
                    "A resolução da imagem é muito grande."
                )

            image.load()
            image.thumbnail((512, 512))

            normalized = image.convert("RGBA")
            output = BytesIO()
            normalized.save(output, format="PNG")

            return output.getvalue()

    except (
        UnidentifiedImageError,
        OSError,
        Image.DecompressionBombError,
    ) as error:
        raise ValueError(
            "Não foi possível abrir a imagem."
        ) from error


def photo_to_data_url(photo: bytes | None) -> str | None:
    if not photo:
        return None

    encoded = base64.b64encode(photo).decode("ascii")

    return f"data:image/png;base64,{encoded}"


def get_owned_company(
    db: Session,
    user: User,
    company_id: int,
) -> Company:
    company = db.scalar(
        select(Company).where(
            Company.id == company_id,
            Company.owner_id == user.id,
        )
    )

    if company is None:
        raise LookupError(
            "Empresa não encontrada para este usuário."
        )

    return company


def read_company_profile(
    db: Session,
    company: Company,
) -> CompanyProfileRead:
    details = db.get(CompanyDetails, company.id)
    photo = db.get(CompanyPhoto, company.id)

    return CompanyProfileRead(
        id=company.id,
        name=company.name,
        tax_profile=company.tax_profile,
        legal_name=details.legal_name if details else None,
        cnpj=details.cnpj if details else None,
        contact_email=details.contact_email if details else None,
        phone=details.phone if details else None,
        photo_data_url=photo_to_data_url(
            photo.photo if photo else None
        ),
    )


def list_owned_companies(
    db: Session,
    user: User,
) -> list[CompanyProfileRead]:
    companies = db.scalars(
        select(Company)
        .where(Company.owner_id == user.id)
        .order_by(Company.id)
    ).all()

    return [
        read_company_profile(db, company)
        for company in companies
    ]


def save_company_profile(
    db: Session,
    user: User,
    data: CompanyProfileWrite,
    company_id: int | None = None,
) -> CompanyProfileRead:
    photo = None

    if data.photo_base64:
        photo = normalize_profile_photo(data.photo_base64)

    if company_id is None:
        company = Company(
            name=data.name,
            tax_profile=data.tax_profile,
            owner_id=user.id,
        )

        db.add(company)
        db.flush()

    else:
        company = get_owned_company(db, user, company_id)
        company.name = data.name
        company.tax_profile = data.tax_profile

    details = db.get(CompanyDetails, company.id)

    if details is None:
        details = CompanyDetails(company_id=company.id)
        db.add(details)

    details.legal_name = data.legal_name
    details.cnpj = data.cnpj
    details.contact_email = data.contact_email
    details.phone = data.phone.strip() if data.phone else None

    if photo:
        photo_record = db.get(CompanyPhoto, company.id)

        if photo_record is None:
            photo_record = CompanyPhoto(
                company_id=company.id,
                photo=photo,
            )
            db.add(photo_record)
        else:
            photo_record.photo = photo

    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()

        raise ProfileConflictError(
            "Não foi possível salvar. Verifique se o CNPJ já existe."
        ) from error

    db.refresh(company)

    return read_company_profile(db, company)


def update_company_photo(
    db: Session,
    user: User,
    company_id: int,
    data: PhotoUpdate,
) -> CompanyProfileRead:
    company = get_owned_company(db, user, company_id)

    photo = None

    if data.photo_base64:
        photo = normalize_profile_photo(data.photo_base64)

    record = db.get(CompanyPhoto, company.id)

    if data.remove_photo:
        if record:
            db.delete(record)

    elif record:
        record.photo = photo

    else:
        db.add(
            CompanyPhoto(
                company_id=company.id,
                photo=photo,
            )
        )

    db.commit()

    return read_company_profile(db, company)


def read_advisor_profile(
    db: Session,
    user: User,
) -> AdvisorProfileRead:
    profile = db.get(AdvisorProfile, user.id)

    return AdvisorProfileRead(
        name=user.name,
        email=user.email,
        crc=profile.crc if profile else None,
        phone=profile.phone if profile else None,
        bio=profile.bio if profile else None,
        photo_data_url=photo_to_data_url(
            profile.photo if profile else None
        ),
    )


def get_or_create_advisor_profile(
    db: Session,
    user: User,
) -> AdvisorProfile:
    profile = db.get(AdvisorProfile, user.id)

    if profile is None:
        profile = AdvisorProfile(user_id=user.id)
        db.add(profile)

    return profile


def save_advisor_profile(
    db: Session,
    user: User,
    data: AdvisorProfileWrite,
) -> AdvisorProfileRead:
    if data.remove_photo and data.photo_base64:
        raise ValueError(
            "Escolha entre enviar ou remover a foto."
        )

    new_photo = None

    if data.photo_base64:
        new_photo = normalize_profile_photo(data.photo_base64)

    if data.email and data.email != user.email:
        password = (
            data.current_password.get_secret_value()
            if data.current_password
            else ""
        )

        if (
            not password
            or not user.password_hash
            or not verify_password(password, user.password_hash)
        ):
            raise PasswordRequiredError(
                "Informe a senha atual para alterar o e-mail."
            )

        existing = db.scalar(
            select(User).where(
                User.email == data.email,
                User.id != user.id,
            )
        )

        if existing:
            raise ProfileConflictError(
                "Este e-mail já está cadastrado."
            )

        user.email = data.email

    if data.name is not None:
        user.name = data.name

    profile = get_or_create_advisor_profile(db, user)

    profile.crc = data.crc.strip() if data.crc else None
    profile.phone = data.phone.strip() if data.phone else None
    profile.bio = data.bio.strip() if data.bio else None

    if data.remove_photo:
        profile.photo = None

    elif new_photo is not None:
        profile.photo = new_photo

    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()

        raise ProfileConflictError(
            "Não foi possível salvar. Verifique o e-mail."
        ) from error

    return read_advisor_profile(db, user)


def update_advisor_photo(
    db: Session,
    user: User,
    data: PhotoUpdate,
) -> AdvisorProfileRead:
    photo = None

    if data.photo_base64:
        photo = normalize_profile_photo(data.photo_base64)

    profile = get_or_create_advisor_profile(db, user)

    if data.remove_photo:
        profile.photo = None
    else:
        profile.photo = photo

    db.commit()

    return read_advisor_profile(db, user)


def needs_profile_setup(
    db: Session,
    user: User,
) -> bool:
    if user.role == "cliente":
        company_id = db.scalar(
            select(Company.id)
            .join(
                CompanyDetails,
                CompanyDetails.company_id == Company.id,
            )
            .where(Company.owner_id == user.id)
            .limit(1)
        )

        return company_id is None

    return db.get(AdvisorProfile, user.id) is None