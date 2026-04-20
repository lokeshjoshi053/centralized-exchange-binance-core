export declare class AppService {
    getHealth(): {
        name: string;
        status: string;
        supportedAssets: readonly ["BTC", "ETH", "SOL", "XRP", "PEPE", "SHIB", "DOGE"];
        queueMode: string;
        binanceMode: string;
    };
}
