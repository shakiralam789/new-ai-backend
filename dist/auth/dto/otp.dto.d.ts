export declare class RequestSignupOtpDto {
    name: string;
    email: string;
    password: string;
}
export declare class VerifySignupOtpDto {
    email: string;
    otp: string;
}
export declare class RequestForgotPasswordOtpDto {
    email: string;
}
export declare class ResetPasswordWithOtpDto {
    email: string;
    otp: string;
    newPassword: string;
}
