import { CognitoJwtVerifier } from 'aws-jwt-verify';

const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID ?? 'ap-south-1_WWBoi9edE',
  tokenUse: 'id',
  clientId: process.env.COGNITO_CLIENT_ID ?? '21j4f3fnp3ejbs0iv9ag1p25b1',
});

export async function verifyCognitoToken(token: string): Promise<boolean> {
  try {
    await verifier.verify(token);
    return true;
  } catch (error) {
    console.error('Cognito token validation failed:', error);
    return false;
  }
}
