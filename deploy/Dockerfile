# Build from the repository root:  docker build -f deploy/Dockerfile -t learn .
# The server has no libraries, so the JDK alone builds it.
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /src
COPY server/src/main/java .
RUN mkdir /out && javac --release 21 -encoding UTF-8 -d /out $(find . -name '*.java') \
 && jar --create --file /learn-server.jar --main-class learn.Main -C /out .

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /learn-server.jar .
COPY web web
ENV SERVER_ADDRESS=0.0.0.0 SERVER_PORT=8080
USER 10001
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s CMD wget -qO /dev/null http://127.0.0.1:8080/api/health || exit 1
ENTRYPOINT ["java", "-jar", "learn-server.jar"]
