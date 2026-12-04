# DevPulse-Project
Automated HTTP endpoint monitoring, real-time telemetry, and incident management platform built with Spring Boot 3, Angular, PostgreSQL, and WebSockets/STOMP.
# 1. Create a .gitignore so heavy build folders (node_modules, target) aren't uploaded
@"
target/
node_modules/
.angular/
dist/
.env
.idea/
.vscode/
*.log
"@ | Out-File -Encoding utf8 .gitignore

# 2. Initialize Git, connect to GitHub, and pull the README commit first
git init
git branch -M main
git remote add origin https://github.com
git pull origin main

# 3. Stage, commit, and push your entire backend + frontend project
git add .
git commit -m "feat: add DevPulse backend and frontend source code"
git push -u origin main
