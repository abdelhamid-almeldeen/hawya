import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { SignInForm } from "../../../modules/auth/components/sign-in-form";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in to Hawya</CardTitle>
        <CardDescription>Access your brand content workspace.</CardDescription>
      </CardHeader>
      <CardContent>
        <SignInForm />
      </CardContent>
    </Card>
  );
}
