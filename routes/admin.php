<?php

declare(strict_types=1);

use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\BillingController;
use App\Http\Controllers\Admin\DocumentReviewController;
use App\Http\Controllers\Admin\FacilityController;
use App\Http\Controllers\Admin\FacilityRequestController;
use App\Http\Middleware\EnsureCentralAuthenticated;
use Illuminate\Support\Facades\Route;

/*
 * Tibu control plane (superadmin). Served on the central domain under /control.
 * These routes operate only on the central (landlord) database.
 */
Route::prefix('control')->name('control.')->group(function () {
    Route::get('login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('login', [AuthController::class, 'login'])->name('login.attempt');

    Route::middleware(EnsureCentralAuthenticated::class)->group(function () {
        Route::post('logout', [AuthController::class, 'logout'])->name('logout');

        Route::get('/', [FacilityController::class, 'index'])->name('facilities.index');
        Route::get('facilities/create', [FacilityController::class, 'create'])->name('facilities.create');
        Route::post('facilities', [FacilityController::class, 'store'])->name('facilities.store');
        Route::post('facilities/{tenant}/suspend', [FacilityController::class, 'suspend'])->name('facilities.suspend');
        Route::post('facilities/{tenant}/activate', [FacilityController::class, 'activate'])->name('facilities.activate');
        Route::post('facilities/{tenant}/verify', [FacilityController::class, 'verify'])->name('facilities.verify');
        Route::delete('facilities/{tenant}', [FacilityController::class, 'destroy'])->name('facilities.destroy');

        // Onboarding queue (requests from the public Get Started page).
        Route::get('requests', [FacilityRequestController::class, 'index'])->name('requests.index');
        Route::get('requests/{facilityRequest}', [FacilityRequestController::class, 'show'])->name('requests.show');
        Route::post('requests/{facilityRequest}/approve', [FacilityRequestController::class, 'approve'])->name('requests.approve');
        Route::get('documents/{document}', [FacilityRequestController::class, 'document'])->name('documents.show');
        // Verification review (Onboarding v2, phase 5).
        Route::post('requests/{facilityRequest}/mfl-verified', [FacilityRequestController::class, 'mflVerified'])->name('requests.mfl-verified');
        Route::post('requests/{facilityRequest}/request-changes', [FacilityRequestController::class, 'requestChanges'])->name('requests.request-changes');
        Route::post('requests/{facilityRequest}/verify', [FacilityRequestController::class, 'verifyFacility'])->name('requests.verify');
        Route::get('requests/{facilityRequest}/documents/{document}', [DocumentReviewController::class, 'show'])->name('requests.documents.show');
        Route::put('requests/{facilityRequest}/documents/{document}', [DocumentReviewController::class, 'update'])->name('requests.documents.update');
        Route::post('requests/{facilityRequest}/documents/{document}/accept', [DocumentReviewController::class, 'accept'])->name('requests.documents.accept');
        Route::post('requests/{facilityRequest}/documents/{document}/reject', [DocumentReviewController::class, 'reject'])->name('requests.documents.reject');
        Route::post('requests/{facilityRequest}/decline', [FacilityRequestController::class, 'decline'])->name('requests.decline');

        // Billing: each facility's own price, invoices and payments.
        Route::get('billing', [BillingController::class, 'index'])->name('billing.index');
        Route::post('billing/plans', [BillingController::class, 'storePlan'])->name('billing.plans.store');
        Route::put('billing/plans/{plan}', [BillingController::class, 'updatePlan'])->name('billing.plans.update');
        Route::get('facilities/{tenant}/billing', [BillingController::class, 'facility'])->name('facilities.billing');
        Route::put('facilities/{tenant}/billing', [BillingController::class, 'saveSubscription'])->name('facilities.billing.save');
        Route::post('facilities/{tenant}/billing/bill-now', [BillingController::class, 'billNow'])->name('facilities.billing.bill-now');
        Route::post('invoices/{invoice}/payments', [BillingController::class, 'recordPayment'])->name('invoices.payments.store');
        Route::post('invoices/{invoice}/void', [BillingController::class, 'void'])->name('invoices.void');
    });
});
