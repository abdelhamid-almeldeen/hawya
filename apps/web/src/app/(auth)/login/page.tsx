import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../../../components/ui/card";
import { ROUTES } from "../../../lib/constants/routes";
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
      <CardFooter className="text-center text-sm text-neutral-600">
        New to Hawya?{" "}
        <Link href={ROUTES.signup} className="font-medium text-neutral-900 underline">
          Create an account
        </Link>
      </CardFooter>
    </Card>
  );
}
