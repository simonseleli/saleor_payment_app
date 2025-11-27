import { AuthData } from "@saleor/app-sdk/APL";

export class AppUrlGenerator {
  constructor(private authData: Pick<AuthData, "appId">) {}

  private getAppBaseUrlRelative(appId: string) {
    // Use /extensions/app/<appId>/app instead of /dashboard/apps/<appId>/app/app
    return `extensions/app/${encodeURIComponent(appId)}/app`;
  }

  private getAppBaseUrlAbsolute(appId: string) {
    // Using SALEOR_DASHBOARD_URL from environment variables
    const saleorDashboardUrl = process.env.SALEOR_DASHBOARD_URL || "http://localhost:9000";
    return `${saleorDashboardUrl}${this.getAppBaseUrlRelative(appId)}`;
  }

  getTransactionDetailsUrl(transactionId: string) {
    const baseUrl = this.getAppBaseUrlAbsolute(this.authData.appId);
    return `${baseUrl}/transactions/${transactionId}`;
  }
}
