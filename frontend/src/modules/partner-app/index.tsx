/**
 * Lifeline 360 Partner app for the web (medicine vendors and nurses/caretakers),
 * mounted at /partner by src/routes/AppRoutes.jsx. Same screens, flows and look
 * as the Android/iOS Partner app.
 */
import AppFrame from '@/modules/app-kit/AppFrame';
import { SafeAreaProvider } from '@/modules/app-kit/safe-area';
import { PartnerStoreProvider } from './store/PartnerStore';
import RootNavigator from './navigation/RootNavigator';

export default function PartnerApp() {
  return (
    <AppFrame title="Lifeline 360 Partner" themeColor="#128078">
      <SafeAreaProvider>
        <PartnerStoreProvider>
          <RootNavigator />
        </PartnerStoreProvider>
      </SafeAreaProvider>
    </AppFrame>
  );
}
