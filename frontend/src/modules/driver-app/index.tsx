/**
 * Lifeline 360 — Driver / Ambulance app for the web, mounted at /driver by src/routes/AppRoutes.jsx.
 * Same screens, flows and look as the Android/iOS Driver app. Dispatch offers and GPS
 * only run while this tab is open, so drivers keep it open (screen on) while online.
 */
import AppFrame from '@/modules/app-kit/AppFrame';
import { SafeAreaProvider } from '@/modules/app-kit/safe-area';
import { DriverStoreProvider } from './store/DriverStore';
import RootNavigator from './navigation/RootNavigator';

export default function DriverApp() {
  return (
    <AppFrame title="Lifeline 360 Driver" themeColor="#0B1B2B">
      <SafeAreaProvider>
        <DriverStoreProvider>
          <RootNavigator />
        </DriverStoreProvider>
      </SafeAreaProvider>
    </AppFrame>
  );
}
