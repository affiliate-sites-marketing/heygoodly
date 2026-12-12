package com.heygoodly.portal.common.exception;

import com.heygoodly.portal.common.dto.ApiResponse;
import jakarta.validation.ConstraintViolationException;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.ExceptionMapper;
import jakarta.ws.rs.ext.Provider;
import org.jboss.logging.Logger;

import java.util.LinkedHashMap;
import java.util.Map;

@Provider
public class GlobalExceptionMapper implements ExceptionMapper<Throwable> {

    private static final Logger LOG = Logger.getLogger(GlobalExceptionMapper.class);

    @Override
    public Response toResponse(Throwable ex) {
        if (ex instanceof AppException appEx) {
            return Response.status(appEx.getStatus())
                    .type(MediaType.APPLICATION_JSON)
                    .entity(ApiResponse.error(appEx.getCode(), appEx.getMessage()))
                    .build();
        }
        if (ex instanceof ConstraintViolationException cve) {
            Map<String, String> errors = new LinkedHashMap<>();
            cve.getConstraintViolations().forEach(v -> {
                String path = v.getPropertyPath().toString();
                String field = path.contains(".") ? path.substring(path.lastIndexOf('.') + 1) : path;
                errors.put(field, v.getMessage());
            });
            return Response.status(Response.Status.BAD_REQUEST)
                    .type(MediaType.APPLICATION_JSON)
                    .entity(ApiResponse.error("VALIDATION_ERROR", "Invalid request parameters", errors))
                    .build();
        }
        if (ex instanceof WebApplicationException wae) {
            int code = wae.getResponse() != null ? wae.getResponse().getStatus() : 500;
            return Response.status(code)
                    .type(MediaType.APPLICATION_JSON)
                    .entity(ApiResponse.error("HTTP_" + code, wae.getMessage() != null ? wae.getMessage() : "Request error"))
                    .build();
        }
        LOG.error("Unhandled exception", ex);
        return Response.status(Response.Status.INTERNAL_SERVER_ERROR)
                .type(MediaType.APPLICATION_JSON)
                .entity(ApiResponse.error("INTERNAL_ERROR", "An unexpected error occurred"))
                .build();
    }
}
