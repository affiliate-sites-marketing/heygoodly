package com.heygoodly.portal.modules.search.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.offer.service.OfferPublicService;
import com.heygoodly.portal.modules.offer.service.OfferPublicService.OfferResponse;
import com.heygoodly.portal.modules.post.service.PostPublicService;
import com.heygoodly.portal.modules.post.service.PostPublicService.PostSummaryResponse;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreSummaryResponse;
import com.heygoodly.portal.modules.store.service.StorePublicService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.List;

@Path("/api/v1")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class SearchPublicResource {

    public record SearchAggregateResponse(
            String query,
            List<StoreSummaryResponse> stores,
            List<OfferResponse> offers,
            List<PostSummaryResponse> posts,
            long totalResults
    ) {}

    @Inject StorePublicService storePublicService;
    @Inject OfferPublicService offerPublicService;
    @Inject PostPublicService postPublicService;

    @GET @Path("/search")
    public ApiResponse<SearchAggregateResponse> search(
            @QueryParam("q") String query,
            @QueryParam("limit") @DefaultValue("10") int limit
    ) {
        return ApiResponse.ok(executeSearch(query, limit));
    }

    @GET @Path("/public/search")
    public ApiResponse<SearchAggregateResponse> searchPublic(
            @QueryParam("q") String query,
            @QueryParam("limit") @DefaultValue("10") int limit
    ) {
        return ApiResponse.ok(executeSearch(query, limit));
    }

    private SearchAggregateResponse executeSearch(String query, int limit) {
        int safeLimit = Math.max(1, Math.min(50, limit));
        String q = query != null ? query.trim() : "";
        var stores = storePublicService.getPublicStores(0, safeLimit, q, null, null, null).content();
        var offers = offerPublicService.searchPublicOffers(0, safeLimit, q).content();
        var posts = postPublicService.getPublicPosts(0, safeLimit, null, null, null, q, null).content();
        return new SearchAggregateResponse(q, stores, offers, posts, (long) stores.size() + offers.size() + posts.size());
    }
}
