export const socialProviders = ['google', 'apple', 'facebook', 'instagram'] as const;
export type SocialProvider = typeof socialProviders[number];
export const providerNames: Record<SocialProvider, string> = {
  google: 'Google', apple: 'Apple', facebook: 'Facebook', instagram: 'Instagram professionale',
};
