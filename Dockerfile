# Stage 1: Build with Maven Wrapper and JDK 25
FROM eclipse-temurin:25-jdk AS builder
WORKDIR /workspace

COPY mvnw pom.xml ./
COPY .mvn .mvn
COPY shared-kernel/pom.xml shared-kernel/
COPY user-module/pom.xml user-module/
COPY tour-module/pom.xml tour-module/
COPY booking-module/pom.xml booking-module/
COPY app-module/pom.xml app-module/

RUN chmod +x mvnw && ./mvnw dependency:go-offline -B

COPY shared-kernel/src shared-kernel/src
COPY user-module/src user-module/src
COPY tour-module/src tour-module/src
COPY booking-module/src booking-module/src
COPY app-module/src app-module/src

RUN ./mvnw package -DskipTests -B

# Stage 2: Minimal JRE runtime as non-root user
FROM eclipse-temurin:25-jre
WORKDIR /app

RUN groupadd --system appgroup && useradd --system --gid appgroup appuser
COPY --from=builder /workspace/app-module/target/*.jar /app/app.jar
RUN chown -R appuser:appgroup /app

USER appuser
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
