"use client";

import { LMSLogo } from "@/components/logo";
import * as Clerk from "@clerk/elements/common";
import * as SignUp from "@clerk/elements/sign-up";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const SignUpPage = () => {
  const { isLoaded, isSignedIn, user } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded) return;
    if (isSignedIn) {
      const role =
        typeof (user?.publicMetadata as any)?.role === "string"
          ? String((user?.publicMetadata as any)?.role).trim().toLowerCase()
          : undefined;
      if (role) {
        router.replace(`/${role}`);
      } else {
        router.replace("/profile");
      }
    }
  }, [isLoaded, isSignedIn, user, router]);

  if (!isLoaded || isSignedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-cyan-50">
        <div className="text-sm text-gray-500">Redirecting...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-32 w-80 h-80 bg-blue-200 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
        <div className="absolute -bottom-40 -left-32 w-80 h-80 bg-cyan-200 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
        <div className="absolute top-40 left-1/2 w-80 h-80 bg-sky-200 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
      </div>

      <SignUp.Root>
        <SignUp.Step
          name="start"
          className="relative bg-white/80 backdrop-blur-lg rounded-2xl shadow-2xl flex flex-col gap-6 w-full max-w-md p-8 border border-white/20"
        >
          <div className="text-center space-y-2">
            <div className="flex items-center justify-center gap-3 mb-2">
              <div className="p-2 bg-blue-600 rounded-xl shadow-lg">
                <LMSLogo size={20} />
              </div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                LMS
              </h1>
            </div>
            <h2 className="text-gray-600 font-medium">Create your account</h2>
            <p className="text-sm text-gray-500">
              Sign up to access the school portal
            </p>
          </div>

          <Clerk.GlobalError className="p-3 text-sm text-red-600 bg-red-50 rounded-lg border border-red-200 flex items-center gap-2" />

          <div className="space-y-5">
            <Clerk.Field name="emailAddress" className="space-y-2">
              <Clerk.Label className="text-sm font-medium text-gray-700">
                Email
              </Clerk.Label>
              <Clerk.Input
                type="email"
                required
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white/50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all duration-200 outline-none placeholder-gray-400"
                placeholder="Enter your email"
              />
              <Clerk.FieldError className="text-xs text-red-500 mt-1 flex items-center gap-1" />
            </Clerk.Field>

            <Clerk.Field name="password" className="space-y-2">
              <Clerk.Label className="text-sm font-medium text-gray-700">
                Password
              </Clerk.Label>
              <Clerk.Input
                type="password"
                required
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white/50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all duration-200 outline-none placeholder-gray-400"
                placeholder="Create a password"
              />
              <Clerk.FieldError className="text-xs text-red-500 mt-1 flex items-center gap-1" />
            </Clerk.Field>

            <Clerk.Field name="confirmPassword" className="space-y-2">
              <Clerk.Label className="text-sm font-medium text-gray-700">
                Confirm password
              </Clerk.Label>
              <Clerk.Input
                type="password"
                required
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white/50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all duration-200 outline-none placeholder-gray-400"
                placeholder="Confirm your password"
              />
              <Clerk.FieldError className="text-xs text-red-500 mt-1 flex items-center gap-1" />
            </Clerk.Field>

            <Clerk.Loading scope="submit">
              {(isLoading) => (
                <SignUp.Action
                  submit
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-semibold py-3.5 rounded-xl shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  <svg
                    className={`w-5 h-5 ${isLoading ? "animate-spin" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4v4m0 8v4m8-8h-4M8 12H4m11.314-5.314l-2.828 2.828m0 5.657l2.828 2.829m-9.9-9.9l2.828 2.828m0 5.657l-2.828 2.829"
                    />
                  </svg>
                  {isLoading ? "Creating account..." : "Create account"}
                </SignUp.Action>
              )}
            </Clerk.Loading>
          </div>

          <div className="relative flex items-center justify-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200"></div>
            </div>
            <div className="relative bg-white/80 px-4 text-sm text-gray-500">
              Or continue with
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <Clerk.Loading scope="provider:google">
              {(isLoading) => (
                <Clerk.Connection
                  name="google"
                  disabled={isLoading}
                  className="p-3 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 transition-colors duration-200 flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span className="text-sm font-medium text-gray-700">
                    Google
                  </span>
                </Clerk.Connection>
              )}
            </Clerk.Loading>
          </div>

          <div className="text-center text-sm text-gray-500 pt-4 border-t border-gray-200">
            Already have an account?{" "}
            <Link
              href="/sign-in"
              className="text-blue-600 hover:text-blue-700 font-medium transition-colors duration-200"
            >
              Sign in
            </Link>
          </div>
        </SignUp.Step>

        <SignUp.Step
          name="continue"
          className="relative bg-white/80 backdrop-blur-lg rounded-2xl shadow-2xl flex flex-col gap-6 w-full max-w-md p-8 border border-white/20"
        >
          <div className="text-center space-y-2">
            <h2 className="text-gray-600 font-medium">Complete your profile</h2>
            <p className="text-sm text-gray-500">
              Add the details we need to finish setting up your account
            </p>
          </div>

          <Clerk.GlobalError className="p-3 text-sm text-red-600 bg-red-50 rounded-lg border border-red-200 flex items-center gap-2" />

          <div className="space-y-5">
            <Clerk.Field name="firstName" className="space-y-2">
              <Clerk.Label className="text-sm font-medium text-gray-700">
                First name
              </Clerk.Label>
              <Clerk.Input
                type="text"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white/50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all duration-200 outline-none placeholder-gray-400"
                placeholder="Enter your first name"
              />
              <Clerk.FieldError className="text-xs text-red-500 mt-1 flex items-center gap-1" />
            </Clerk.Field>

            <Clerk.Field name="lastName" className="space-y-2">
              <Clerk.Label className="text-sm font-medium text-gray-700">
                Last name
              </Clerk.Label>
              <Clerk.Input
                type="text"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white/50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all duration-200 outline-none placeholder-gray-400"
                placeholder="Enter your last name"
              />
              <Clerk.FieldError className="text-xs text-red-500 mt-1 flex items-center gap-1" />
            </Clerk.Field>

            <Clerk.Field name="username" className="space-y-2">
              <Clerk.Label className="text-sm font-medium text-gray-700">
                Username
              </Clerk.Label>
              <Clerk.Input
                type="text"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white/50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all duration-200 outline-none placeholder-gray-400"
                placeholder="Choose a username"
              />
              <Clerk.FieldError className="text-xs text-red-500 mt-1 flex items-center gap-1" />
            </Clerk.Field>

            <Clerk.Loading scope="submit">
              {(isLoading) => (
                <SignUp.Action
                  submit
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-semibold py-3.5 rounded-xl shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  <svg
                    className={`w-5 h-5 ${isLoading ? "animate-spin" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 12h16m-8-8v16"
                    />
                  </svg>
                  {isLoading ? "Saving..." : "Continue"}
                </SignUp.Action>
              )}
            </Clerk.Loading>
          </div>
        </SignUp.Step>

        <SignUp.Step
          name="verifications"
          className="relative bg-white/80 backdrop-blur-lg rounded-2xl shadow-2xl flex flex-col gap-6 w-full max-w-md p-8 border border-white/20"
        >
          <div className="text-center space-y-2">
            <h2 className="text-gray-600 font-medium">Verify your email</h2>
            <p className="text-sm text-gray-500">
              Enter the verification code sent to your email
            </p>
          </div>

          <Clerk.GlobalError className="p-3 text-sm text-red-600 bg-red-50 rounded-lg border border-red-200 flex items-center gap-2" />

          <SignUp.Strategy name="email_code">
            <div className="space-y-5">
              <Clerk.Field name="code" className="space-y-2">
                <Clerk.Label className="text-sm font-medium text-gray-700">
                  Verification code
                </Clerk.Label>
                <Clerk.Input
                  type="text"
                  required
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-white/50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all duration-200 outline-none placeholder-gray-400"
                  placeholder="Enter the code"
                />
                <Clerk.FieldError className="text-xs text-red-500 mt-1 flex items-center gap-1" />
              </Clerk.Field>

              <Clerk.Loading scope="submit">
                {(isLoading) => (
                  <SignUp.Action
                    submit
                    disabled={isLoading}
                    className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-semibold py-3.5 rounded-xl shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {isLoading ? "Verifying..." : "Verify"}
                  </SignUp.Action>
                )}
              </Clerk.Loading>

              <div className="text-center">
                <SignUp.Action
                  resend
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium transition-colors duration-200"
                >
                  Resend code
                </SignUp.Action>
              </div>
            </div>
          </SignUp.Strategy>

          <SignUp.Strategy name="email_link">
            <div className="space-y-4 text-center">
              <p className="text-sm text-gray-600">
                We sent a verification link to your email address. Open it to
                finish creating your account.
              </p>
              <SignUp.Action
                resend
                className="text-sm text-blue-600 hover:text-blue-700 font-medium transition-colors duration-200"
              >
                Resend verification link
              </SignUp.Action>
            </div>
          </SignUp.Strategy>
        </SignUp.Step>
      </SignUp.Root>

      <style jsx global>{`
        @keyframes blob {
          0% {
            transform: translate(0px, 0px) scale(1);
          }
          33% {
            transform: translate(30px, -50px) scale(1.1);
          }
          66% {
            transform: translate(-20px, 20px) scale(0.9);
          }
          100% {
            transform: translate(0px, 0px) scale(1);
          }
        }
        .animate-blob {
          animation: blob 7s infinite;
        }
        .animation-delay-2000 {
          animation-delay: 2s;
        }
        .animation-delay-4000 {
          animation-delay: 4s;
        }
      `}</style>
    </div>
  );
};

export default SignUpPage;
