"""Print a PBKDF2 password hash for REVIEWRISK_ADMIN_PASSWORD_HASH."""
from getpass import getpass

from backend.security import hash_password


if __name__ == "__main__":
    print(hash_password(getpass("Admin password (input hidden): ")))
