// The "privacy policy" link of Health Connect opens the policy of ZELLA, not its first screen: Google
// Play asks for it. A small activity turns the question of the system into the link of that screen.
const fs = require('node:fs');
const path = require('node:path');

const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const NAME = 'HealthPrivacyActivity';
const LINK = 'zella://legal/privacy';
const RATIONALE = 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE';

const code = (pkg) => `package ${pkg}

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle

class ${NAME} : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("${LINK}")).setPackage(packageName))
    finish()
  }
}
`;

/** Runs after the plugin of the library, which sends both questions to the main activity. */
const withManifest = (config) =>
  withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    const main = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults);
    const asks = (filter) => filter.action?.some((a) => a.$['android:name'] === RATIONALE);
    main['intent-filter'] = main['intent-filter'].filter((filter) => !asks(filter));
    const mine = `.${NAME}`;
    app.activity = [
      ...app.activity.filter((one) => one.$['android:name'] !== mine),
      {
        $: {
          'android:name': mine,
          'android:exported': 'true',
          'android:theme': '@android:style/Theme.NoDisplay',
        },
        'intent-filter': [{ action: [{ $: { 'android:name': RATIONALE } }] }],
      },
    ];
    for (const alias of app['activity-alias'] ?? []) {
      if (alias.$['android:name'] === 'ViewPermissionUsageActivity') {
        alias.$['android:targetActivity'] = mine;
      }
    }
    return mod;
  });

const withCode = (config) =>
  withDangerousMod(config, [
    'android',
    (mod) => {
      const pkg = AndroidConfig.Package.getPackage(mod);
      const folder = path.join(
        mod.modRequest.platformProjectRoot,
        'app/src/main/java',
        ...pkg.split('.'),
      );
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(path.join(folder, `${NAME}.kt`), code(pkg));
      return mod;
    },
  ]);

module.exports = (config) => withCode(withManifest(config));
