FROM docker:29.10.2-cli AS docker-cli

FROM maven:3.10.2-eclipse-temurin-21-noble AS build
WORKDIR /workspace
COPY pom.xml .
RUN mvn -B -q -DskipTests dependency:go-offline
COPY src ./src
RUN mvn -B -q package -DskipTests

FROM eclipse-temurin:21-jre-noble
WORKDIR /app
RUN useradd --system --uid 10001 --create-home appuser \
    && mkdir -p /compile-data/input /compile-data/output /data/repositories \
    && chown -R 10001:10001 /compile-data /data/repositories
COPY --from=docker-cli /usr/local/bin/docker /usr/local/bin/docker
COPY --from=build /workspace/target/resume-workspace-0.1.0-SNAPSHOT.jar /app/app.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
