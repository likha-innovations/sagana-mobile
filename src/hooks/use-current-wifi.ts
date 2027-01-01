import { useAppTranslation } from '@/i18n/use-app-translation';
import { useState, useCallback } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { Platform, PermissionsAndroid } from 'react-native';
import * as Location from 'expo-location';
import * as burnt from 'burnt';

export function useCurrentWifi() {
  const { t } = useAppTranslation();
  const [ssid, setSsid] = useState<string | null>(null);
  const [isFetching, setIsFetching] = useState(false);

  const fetchWifi = useCallback(async () => {
    setIsFetching(true);
    try {
      // Android requires Location Services to be physically ON to read Wi-Fi SSID
      const locationEnabled = await Location.hasServicesEnabledAsync();
      if (!locationEnabled) {
        burnt.toast({
          title: t('registration.enableLocationServices'),
          message: t('registration.androidRequiresLocationToBeOnToRead'),
          preset: 'error',
        });
        setIsFetching(false);
        return null;
      }

      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          burnt.toast({ title: t('registration.locationPermissionRequiredToReadWiFi'), preset: 'error' });
          setIsFetching(false);
          return null;
        }

        // Android 13+ (API 33+) requires NEARBY_WIFI_DEVICES to read SSID via WifiManager
        if ((Platform.Version as number) >= 33) {
          await PermissionsAndroid.request('android.permission.NEARBY_WIFI_DEVICES' as never);
        }
      }

      NetInfo.configure({ shouldFetchWiFiSSID: true });
      const state = await NetInfo.fetch();

      if (state.type === 'wifi' && state.details && 'ssid' in state.details) {
        const networkSsid = state.details.ssid;
        if (networkSsid && networkSsid !== '<unknown ssid>') {
          setSsid(networkSsid);
          setIsFetching(false);
          burnt.toast({ title: t('registration.wiFiSsidRetrieved'), preset: 'done' });
          return networkSsid;
        } else {
          burnt.toast({ title: t('registration.couldNotReadSsidEnsureLocationIsEnabled'), preset: 'error' });
        }
      } else {
        burnt.toast({ title: t('registration.notConnectedToAWiFiNetwork'), preset: 'error' });
      }

      setIsFetching(false);
      return null;
    } catch {
      burnt.toast({ title: t('registration.failedToReadNetworkInformation'), preset: 'error' });
      setIsFetching(false);
      return null;
    }
  }, [t]);

  return { ssid, isFetching, fetchWifi };
}
