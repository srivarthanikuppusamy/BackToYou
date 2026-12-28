
from getpass import getpass
from werkzeug.security import generate_password_hash

password = getpass("Enter your new admin password: ")
confirm = getpass("Confirm your new admin password: ")

if password != confirm:
    print("Passwords do not match.")
    raise SystemExit(1)

if len(password) < 12:
    print("Password must contain at least 12 characters.")
    raise SystemExit(1)

password_hash = generate_password_hash(password)

print("\nYour new password hash is:\n")
print(password_hash)
print("\nCopy this hash into BACKTOYOU_ADMIN_PASSWORD_HASH in your .env file.")
