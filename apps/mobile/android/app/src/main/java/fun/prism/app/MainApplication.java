package fun.prism.app;

import android.app.Application;

/**
 * 棱镜 Prism 的 Android Application。
 *
 * CapacitorHttp 是内置插件，默认已注册到 Bridge，无需手动注册；
 * 界面的加载路径由 capacitor.config.ts 的 webDir（dist → assets/public）决定。
 */
public class MainApplication extends Application {}
