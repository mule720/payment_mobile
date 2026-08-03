import Constants from 'expo-constants';

export const GRAPHQL_ENDPOINT =
  process.env.EXPO_PUBLIC_GRAPHQL_ENDPOINT ||
  'http://localhost:8005/graphql/';

export const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:8005';

export const TOKEN_KEY = 'payment_token';

export const APP_NAME = 'PayVault Mobile';

export const getAppConfig = () => ({
  graphqlEndpoint: GRAPHQL_ENDPOINT,
  apiBaseUrl: API_BASE,
  extra: Constants.expoConfig?.extra,
});
