export const uniqueBucketName = (provider: string) => {
  return `sab-test-${provider}-${Date.now().toString(36)}`;
}