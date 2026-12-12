package com.heygoodly.portal.modules.subscriber.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.subscriber.service.SubscriberService;
import com.heygoodly.portal.modules.subscriber.service.SubscriberService.SubscriberRequest;
import com.heygoodly.portal.modules.subscriber.service.SubscriberService.SubscriberResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

@Path("/api/v1")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class SubscriberResource {

    private final SubscriberService subscriberService;

    @Inject
    public SubscriberResource(SubscriberService subscriberService) {
        this.subscriberService = subscriberService;
    }

    @POST @Path("/subscribers")
    public Response subscribe(@Valid SubscriberRequest req, @HeaderParam("X-Forwarded-For") String xff) {
        SubscriberResponse res = subscriberService.subscribe(req, xff);
        return Response.status(Response.Status.CREATED).entity(ApiResponse.success(res, "Subscribed successfully.")).build();
    }

    @POST @Path("/public/subscribers")
    public Response subscribePublic(@Valid SubscriberRequest req, @HeaderParam("X-Forwarded-For") String xff) {
        SubscriberResponse res = subscriberService.subscribe(req, xff);
        return Response.status(Response.Status.CREATED).entity(ApiResponse.success(res, "Subscribed successfully.")).build();
    }
}
