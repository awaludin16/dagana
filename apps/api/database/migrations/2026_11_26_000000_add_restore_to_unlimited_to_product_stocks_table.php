<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_stocks', function (Blueprint $table): void {
            $table->boolean('restore_to_unlimited')->default(false)->after('low_stock_threshold');
        });
    }

    public function down(): void
    {
        Schema::table('product_stocks', function (Blueprint $table): void {
            $table->dropColumn('restore_to_unlimited');
        });
    }
};
