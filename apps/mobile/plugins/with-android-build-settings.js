const { withGradleProperties, withProjectBuildGradle } = require('@expo/config-plugins');

/**
 * Ensures Android prebuild preserves Windows C++ / NDK Gradle memory settings
 * and Play Store targetSdkVersion=35 across `expo prebuild --clean`.
 */
module.exports = function withAndroidBuildSettings(config) {
  config = withGradleProperties(config, (cfg) => {
    const targetKey = 'org.gradle.jvmargs';
    const targetVal = '-Xmx4096m -XX:MaxMetaspaceSize=512m';
    const existing = cfg.modResults.find(
      (item) => item.type === 'property' && item.key === targetKey
    );
    if (existing) {
      existing.value = targetVal;
    } else {
      cfg.modResults.push({ type: 'property', key: targetKey, value: targetVal });
    }
    return cfg;
  });

  config = withProjectBuildGradle(config, (cfg) => {
    if (cfg.modResults.language === 'groovy') {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /targetSdkVersion\s*=\s*Integer\.parseInt\(findProperty\('android\.targetSdkVersion'\)\s*\?:\s*'\d+'\)/,
        "targetSdkVersion = Integer.parseInt(findProperty('android.targetSdkVersion') ?: '35')"
      );
    }
    return cfg;
  });

  return config;
};
