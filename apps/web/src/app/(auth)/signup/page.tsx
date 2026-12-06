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
import { SignUpForm } from "../../../modules/auth/components/sign-up-form";

export const dynamic = "force-dynamic";

export default function SignUpPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Create your Hawya account</CardTitle>
        <CardDescription>Start building your brand content workspace.</CardDescription>
      </CardHeader>
      <CardContent>
        <SignUpForm />
      </CardContent>
      <CardFooter className="text-center text-sm text-neutral-600">
        Already have an account?{" "}
        <Link href={ROUTES.login} className="font-medium text-neutral-900 underline">
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
