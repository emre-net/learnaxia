import React, { useEffect, useRef } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '@/hooks/use-language';
import { BrandLoader } from '@/components/ui/brand-loader';
import { extractApiErrorMessage, t } from '@learnaxia/shared';

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{
    accessToken?: string;
    refreshToken?: string;
    error?: string;
  }>();
  const { loginWithTokens, user } = useAuth();
  const { language } = useLanguage();
  const router = useRouter();
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    if (user?.id) {
      handledRef.current = true;
      router.replace('/(tabs)');
      return;
    }

    const resolveTokens = async () => {
      let accessToken = typeof params.accessToken === 'string' ? params.accessToken : undefined;
      let refreshToken = typeof params.refreshToken === 'string' ? params.refreshToken : undefined;
      let error = typeof params.error === 'string' ? params.error : undefined;

      if (!accessToken && !error) {
        try {
          const initialUrl = await Linking.getInitialURL();
          if (initialUrl && initialUrl.includes('auth/callback')) {
            const parsed = Linking.parse(initialUrl);
            accessToken = (parsed.queryParams?.accessToken as string) || undefined;
            refreshToken = (parsed.queryParams?.refreshToken as string) || undefined;
            error = (parsed.queryParams?.error as string) || undefined;
          }
        } catch {
          // ignore
        }
      }

      if (handledRef.current) return;
      handledRef.current = true;

      if (error) {
        Alert.alert(t('auth.errorTitle', language), `${language === 'en' ? 'Google sign-in failed:' : 'Google ile giriş başarısız:'} ${error}`);
        router.replace('/login');
        return;
      }

      if (!accessToken) {
        router.replace('/login');
        return;
      }

      try {
        await loginWithTokens(accessToken, refreshToken);
      } catch (err) {
        Alert.alert(
          t('auth.errorTitle', language),
          extractApiErrorMessage(err, language === 'en' ? 'Google sign-in failed.' : 'Google ile giriş sırasında bir hata oluştu.')
        );
        router.replace('/login');
      }
    };

    resolveTokens();
  }, [params.accessToken, params.refreshToken, params.error, loginWithTokens, router, language, user?.id]);

  return (
    <View style={styles.container}>
      <BrandLoader size="lg" />
      <Text style={styles.text}>
        {language === 'en' ? 'Completing sign in...' : 'Oturum açılıyor...'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09090B',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  text: {
    color: '#A1A1AA',
    fontSize: 15,
    fontWeight: '600',
  },
});
