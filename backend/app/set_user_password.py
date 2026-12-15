import sys
from getpass import getpass

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import User


def main() -> None:
    if len(sys.argv) != 2:
        print("Uso: python -m app.set_user_password ID_DO_USUARIO")
        raise SystemExit(1)

    try:
        user_id = int(sys.argv[1])
    except ValueError:
        print("O ID precisa ser um número inteiro.")
        raise SystemExit(1) from None

    password = getpass("Nova senha (mínimo 8 caracteres): ")
    confirmation = getpass("Repita a senha: ")

    if len(password) < 8:
        print("A senha precisa ter pelo menos 8 caracteres.")
        raise SystemExit(1)

    if password != confirmation:
        print("As senhas não coincidem.")
        raise SystemExit(1)

    with SessionLocal() as db:
        user = db.get(User, user_id)
        if user is None:
            print(f"Usuário de ID {user_id} não encontrado.")
            raise SystemExit(1)

        user.password_hash = hash_password(password)
        db.commit()
        print(f"Senha definida para {user.email} (perfil: {user.role}).")


if __name__ == "__main__":
    main()
