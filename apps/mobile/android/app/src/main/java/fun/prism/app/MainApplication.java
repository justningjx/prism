package fun.prism.app;

import android.app.Application;
import com.getcapacitor.Config;
import com.getcapacitor.Plugin;

public class MainApplication extends Application {

    @Override
    public void onCreate() {
        super.onCreate();

        // 让 Capacitor 加载 android/app/src/main/assets/public 下的 Web 资源
        Config config = new Config(this);
        config.setServerBasePath("public");
        config.setAllowNavigation("fun.prism.app");

        // 注册需要的插件
        registerPlugin(com.getcapacitor.plugin.CapacitorHttp.class);
    }
}
