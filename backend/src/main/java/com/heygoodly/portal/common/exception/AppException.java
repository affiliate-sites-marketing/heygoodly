package com.heygoodly.portal.common.exception;

import jakarta.ws.rs.core.Response;

public class AppException extends RuntimeException {

    private final Response.Status status;
    private final String code;

    public AppException(Response.Status status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public Response.Status getStatus() {
        return status;
    }

    public String getCode() {
        return code;
    }

    public static AppException notFound(String message) {
        return new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", message);
    }

    public static AppException badRequest(String message) {
        return new AppException(Response.Status.BAD_REQUEST, "BAD_REQUEST", message);
    }

    public static AppException unauthorized(String message) {
        return new AppException(Response.Status.UNAUTHORIZED, "UNAUTHORIZED", message);
    }

    public static AppException forbidden(String message) {
        return new AppException(Response.Status.FORBIDDEN, "FORBIDDEN", message);
    }

    public static AppException conflict(String message) {
        return new AppException(Response.Status.CONFLICT, "CONFLICT", message);
    }

    public static AppException tooManyRequests(String message) {
        return new AppException(Response.Status.TOO_MANY_REQUESTS, "TOO_MANY_REQUESTS", message);
    }
}
