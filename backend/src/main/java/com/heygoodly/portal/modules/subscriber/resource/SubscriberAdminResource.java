package com.heygoodly.portal.modules.subscriber.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.subscriber.service.SubscriberService;
import com.heygoodly.portal.modules.subscriber.service.SubscriberService.SubscriberResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PATCH;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

@Path("/api/v1/admin/subscribers")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class SubscriberAdminResource {

    private final SubscriberService subscriberService;

    @Inject
    public SubscriberAdminResource(SubscriberService subscriberService) {
        this.subscriberService = subscriberService;
    }

    @GET
    @RequirePermission(PermissionConstants.SUBSCRIBER_VIEW)
    public ApiResponse<PageResponse<SubscriberResponse>> listAdmin(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("20") int size,
            @QueryParam("status") String status,
            @QueryParam("search") String search
    ) { return ApiResponse.ok(subscriberService.listAdmin(page, size, status, search)); }

    @PATCH @Path("/{id}/unsubscribe")
    @RequirePermission(PermissionConstants.SUBSCRIBER_DELETE)
    public ApiResponse<SubscriberResponse> unsubscribe(@PathParam("id") Long id) { return ApiResponse.ok(subscriberService.unsubscribe(id)); }

    @DELETE @Path("/{id}")
    @RequirePermission(PermissionConstants.SUBSCRIBER_DELETE)
    public ApiResponse<Void> delete(@PathParam("id") Long id) { subscriberService.delete(id); return ApiResponse.ok("Subscriber deleted", null); }
}
