FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /build

COPY pom.xml .
COPY src ./src
RUN apk add --no-cache maven
RUN mvn clean package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S devpulse && adduser -S devpulse -G devpulse
USER devpulse:devpulse

COPY --from=builder /build/target/*.jar app.jar
EXPOSE 8080 8081

ENTRYPOINT ["java", "-jar", "app.jar"]
