package com.djoussetech.md;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Plugin Capacitor Google Play Billing v8 pour DJOUSSE TECH EVOLUTION.
 */
@CapacitorPlugin(name = "Billing")
public class BillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private static final String PREFS_NAME = "djousse_billing";
    private static final String KEY_PREMIUM = "is_premium";

    private BillingClient billingClient;
    private final Map<String, ProductDetails> cachedProductDetails = new ConcurrentHashMap<>();

    @Override
    public void load() {
        super.load();
        initBillingClient();
    }

    private void initBillingClient() {
        PendingPurchasesParams pendingPurchasesParams = PendingPurchasesParams.newBuilder()
                .enableOneTimeProducts()
                .build();

        billingClient = BillingClient.newBuilder(getContext())
                .setListener(this)
                .enablePendingPurchases(pendingPurchasesParams)
                .build();

        startConnection(null);
    }

    private void startConnection(@Nullable Runnable onConnected) {
        if (billingClient == null) return;
        if (billingClient.isReady()) {
            if (onConnected != null) onConnected.run();
            return;
        }

        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    queryActivePurchases();
                    if (onConnected != null) onConnected.run();
                }
            }

            @Override
            public void onBillingServiceDisconnected() {}
        });
    }

    @PluginMethod
    public void isPremium(PluginCall call) {
        SharedPreferences sp = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        boolean premium = sp.getBoolean(KEY_PREMIUM, false);
        JSObject ret = new JSObject();
        ret.put("premium", premium);
        call.resolve(ret);
    }

    @PluginMethod
    public void queryProducts(PluginCall call) {
        startConnection(() -> {
            List<QueryProductDetailsParams.Product> productList = new ArrayList<>();
            productList.add(QueryProductDetailsParams.Product.newBuilder()
                    .setProductId("djousse_premium_monthly")
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build());
            productList.add(QueryProductDetailsParams.Product.newBuilder()
                    .setProductId("djousse_premium_yearly")
                    .setProductType(BillingClient.ProductType.SUBS)
                    .build());

            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                    .setProductList(productList)
                    .build();

            billingClient.queryProductDetailsAsync(params, (billingResult, productDetailsResult) -> {
                List<ProductDetails> productDetailsList = productDetailsResult.getProductDetailsList();
                if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && productDetailsList != null) {
                    JSArray productsArray = new JSArray();
                    for (ProductDetails details : productDetailsList) {
                        cachedProductDetails.put(details.getProductId(), details);
                        JSObject obj = new JSObject();
                        obj.put("productId", details.getProductId());
                        obj.put("title", details.getTitle());
                        obj.put("description", details.getDescription());
                        productsArray.put(obj);
                    }
                    JSObject res = new JSObject();
                    res.put("products", productsArray);
                    call.resolve(res);
                } else {
                    call.reject("Erreur de requête des produits Google Play : " + billingResult.getDebugMessage());
                }
            });
        });
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        String productId = call.getString("productId");
        if (productId == null || productId.isEmpty()) {
            call.reject("productId requis");
            return;
        }

        startConnection(() -> {
            ProductDetails details = cachedProductDetails.get(productId);
            if (details == null) {
                call.reject("Produit non trouvé. Veuillez d'abord appeler queryProducts().");
                return;
            }

            List<BillingFlowParams.ProductDetailsParams> productDetailsParamsList = new ArrayList<>();
            BillingFlowParams.ProductDetailsParams.Builder paramBuilder =
                    BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details);

            if (details.getProductType().equals(BillingClient.ProductType.SUBS) &&
                    details.getSubscriptionOfferDetails() != null &&
                    !details.getSubscriptionOfferDetails().isEmpty()) {
                String offerToken = details.getSubscriptionOfferDetails().get(0).getOfferToken();
                paramBuilder.setOfferToken(offerToken);
            }

            productDetailsParamsList.add(paramBuilder.build());

            BillingFlowParams billingFlowParams = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(productDetailsParamsList)
                    .build();

            if (getActivity() != null) {
                BillingResult result = billingClient.launchBillingFlow(getActivity(), billingFlowParams);
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    call.resolve();
                } else {
                    call.reject("Impossible d'ouvrir le paiement : " + result.getDebugMessage());
                }
            } else {
                call.reject("Activity introuvable");
            }
        });
    }

    @PluginMethod
    public void restorePurchases(PluginCall call) {
        startConnection(() -> {
            queryActivePurchases();
            SharedPreferences sp = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            boolean isPrem = sp.getBoolean(KEY_PREMIUM, false);
            JSObject res = new JSObject();
            res.put("restored", true);
            res.put("premium", isPrem);
            call.resolve(res);
        });
    }

    private void queryActivePurchases() {
        if (billingClient == null || !billingClient.isReady()) return;

        billingClient.queryPurchasesAsync(
                QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(),
                (billingResult, list) -> handlePurchasesResult(list)
        );
    }

    private void handlePurchasesResult(List<Purchase> purchases) {
        boolean hasActivePurchase = false;
        if (purchases != null) {
            for (Purchase purchase : purchases) {
                if (purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    hasActivePurchase = true;
                    if (!purchase.isAcknowledged()) {
                        acknowledgePurchase(purchase);
                    }
                }
            }
        }
        setPremiumStatus(hasActivePurchase);
    }

    private void acknowledgePurchase(Purchase purchase) {
        AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder()
                .setPurchaseToken(purchase.getPurchaseToken())
                .build();
        billingClient.acknowledgePurchase(params, billingResult -> {});
    }

    private void setPremiumStatus(boolean isPremium) {
        SharedPreferences sp = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        sp.edit().putBoolean(KEY_PREMIUM, isPremium).apply();
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, @Nullable List<Purchase> purchases) {
        if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
            handlePurchasesResult(purchases);
        }
    }
}
