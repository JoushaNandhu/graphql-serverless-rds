import { CognitoJwtVerifier } from 'aws-jwt-verify';

const userPoolId = process.env.COGNITO_USER_POOL_ID ?? 'ap-south-1_WWBoi9edE';
const clientId = process.env.COGNITO_CLIENT_ID ?? '21j4f3fnp3ejbs0iv9ag1p25b1';

const verifier = CognitoJwtVerifier.create({
  userPoolId,
  tokenUse: 'id',
  clientId,
});

export async function verifyCognitoToken(token: string): Promise<boolean> {
  if (!token || !token.trim()) {
    return false;
  }

  try {
    await verifier.verify(token.trim());
    return true;
  } catch (error) {
    console.warn(
      JSON.stringify({
        level: 'warn',
        message: 'Cognito token validation failed',
        reason: error instanceof Error ? error.message : 'Unknown verification error',
      }),
    );
    return false;
  }
}
