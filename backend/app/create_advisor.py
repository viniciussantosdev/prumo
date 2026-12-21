from getpass import getpass

from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError

from app.db.session import SessionLocal
from app.schemas.auth import RegisterRequest
from app.schemas.user import UserCreate
from app.services.profile_service import create_user


def main():
    print("Cadastro local de contador — Prumo")

    name = input("Nome: ").strip()
    email = input("E-mail: ").strip().lower()
    password = getpass("Senha: ")
    confirmation = getpass("Confirme a senha: ")

    if password != confirmation:
        print("As senhas não coincidem.")
        return

    try:
        registration = RegisterRequest(
            name=name,
            email=email,
            password=password,
        )

        data = UserCreate(
            name=registration.name,
            email=registration.email,
            password=registration.password,
            role="consultor",
        )

        with SessionLocal() as db:
            try:
                user = create_user(db, data)
                print(f"Contador cadastrado. ID: {user.id}")
            except IntegrityError:
                db.rollback()
                print("Não foi possível cadastrar. Confira o e-mail.")
            except ValueError as error:
                db.rollback()
                print(error)

    except ValidationError:
        print("Confira o nome, e-mail e a senha de pelo menos 8 caracteres.")


if __name__ == "__main__":
    main()