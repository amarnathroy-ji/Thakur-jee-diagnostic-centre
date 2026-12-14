# THAKUR JEE Diagnostic Center & Lab (Java 17 + Spring Boot 3 + MySQL)

Complete full-stack diagnostic center web application and secure admin portal for **THAKUR JEE Diagnostic Center & Lab** (`6VPF+M44, NH 33, Bhaunathpur, Bihar 812004, India`).

## Key Rules & Architecture
- **Stack**: Java 17+, Spring Boot 3.3, Spring MVC + Thymeleaf, HTML5, CSS3, Vanilla JS, Spring Data JPA, Spring Security 6, MySQL 8.
- **No Pricing Displayed**: Zero test prices, fees, discounts, or currency fields exist in the UI, APIs, or database schema.
- **Role-Based Admin Security**: Public admin registration is disabled. Owner accounts are bootstrapped exclusively via environment variables (`ADMIN_INITIAL_PASSWORD`), and only `ROLE_OWNER` can provision additional `ROLE_ADMIN` staff accounts.

## Replacing the Logo
Replace `src/main/resources/static/images/logo.svg` (or add `logo.png` and update the `<img>` reference in `templates/fragments/layout.html`) with your clinic's logo file.

## Local Setup & Running

### 1. Create MySQL Database
```bash
mysql -u root -p < database/schema.sql
```

### 2. Configure Environment Variables
```bash
export DB_URL="jdbc:mysql://localhost:3306/thakur_jee_diagnostic?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata"
export DB_USERNAME="root"
export DB_PASSWORD="your_mysql_password"
export ADMIN_INITIAL_USERNAME="owner"
export ADMIN_INITIAL_PASSWORD="ChooseAStrongOwnerPassword123!"
```

### 3. Build & Run
```bash
mvn clean spring-boot:run
```

## Routes
- **Public**: `/`, `/about`, `/services`, `/test-categories`, `/book-appointment`, `/contact`
- **Admin Portal**: `/admin/login`, `/admin/dashboard`, `/admin/appointments`, `/admin/settings`
- **REST APIs**:
  - `GET /api/public/categories`, `GET /api/public/settings`, `POST /api/public/appointments`
  - `GET /api/admin/dashboard`, `GET /api/admin/appointments`, `PATCH /api/admin/appointments/{id}/status`
  - `GET/POST/PUT/PATCH/DELETE /api/admin/test-categories`
  - `GET/PUT /api/admin/settings`
  - `GET/POST/DELETE /api/admin/admins` (`ROLE_OWNER` only)
