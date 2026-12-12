# =============================================================================
# Stage 1: Build GraalVM / Mandrel Native Binary (Quarkus 3.17.6 + JDK 21)
# =============================================================================
FROM quay.io/quarkus/ubi-quarkus-mandrel-builder-image:jdk-21 AS builder
USER root
WORKDIR /app

COPY --from=maven:3.9.9-eclipse-temurin-21-alpine /usr/share/maven /usr/share/maven
ENV PATH="/usr/share/maven/bin:${PATH}"

COPY pom.xml .
RUN mvn -B dependency:go-offline

COPY src ./src
RUN mvn -B package -Dnative -DskipTests \
    -Dquarkus.native.additional-build-args="-H:+ReportExceptionStackTraces,-J-Xmx4g"

# =============================================================================
# Stage 2: Ultra-Tiny Quarkus Native Runtime (~35-45 MB RAM, ~0.06s boot, curl)
# =============================================================================
FROM registry.access.redhat.com/ubi9/ubi-minimal:9.4
WORKDIR /work/

RUN chown 1001 /work && chmod "g+rwX" /work && chown 1001:root /work
COPY --from=builder --chown=1001:root --chmod=0755 /app/target/*-runner /work/application

EXPOSE 8080
USER 1001

ENTRYPOINT ["./application", "-Dquarkus.http.host=0.0.0.0", "-Xmx96m"]
