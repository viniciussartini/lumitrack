import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { ConfirmDialog } from "@/components/ui/ConfirmDialog"
import { Input } from "@/components/ui/Input"
import { useDeleteUser } from "@/hooks/queries/useUserMutations"
import { extractErrorMessage } from "@/services/api"
import { makeDeleteAccountSchema, type DeleteAccountFormData } from "@/schemas/profile.schema"

interface DeleteAccountDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    userId: string
    mfaEnabled: boolean
    /** Chamado depois que a conta deixou de existir. */
    onDeleted: () => Promise<void>
}

// Estado do formulário e da exclusão. Fechar descarta a senha digitada e o erro.
function useDeleteAccountForm({
    onOpenChange,
    userId,
    mfaEnabled,
    onDeleted,
}: Omit<DeleteAccountDialogProps, "open">) {
    const deleteUser = useDeleteUser()
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<DeleteAccountFormData>({
        resolver: zodResolver(makeDeleteAccountSchema(mfaEnabled)),
        defaultValues: { password: "", code: "" },
    })

    const handleOpenChange = (next: boolean): void => {
        if (!next) {
            reset()
            deleteUser.reset()
        }
        onOpenChange(next)
    }

    const submit = handleSubmit(({ password, code }) => {
        const trimmedCode = code?.trim()
        deleteUser.mutate(
            { id: userId, password, ...(trimmedCode && { code: trimmedCode }) },
            { onSuccess: () => void onDeleted() },
        )
    })

    return { deleteUser, register, errors, handleOpenChange, submit }
}

/**
 * Confirmação da exclusão de conta: pede a senha atual e, com MFA ativo, o
 * código. A recusa do servidor aparece no próprio diálogo.
 */
export const DeleteAccountDialog = ({ open, ...form }: DeleteAccountDialogProps) => {
    const { deleteUser, register, errors, handleOpenChange, submit } = useDeleteAccountForm(form)

    return (
        <ConfirmDialog
            open={open}
            onOpenChange={handleOpenChange}
            title="Excluir sua conta?"
            description={`Sua conta e todos os dados associados (propriedades, medidores, alertas) serão removidos para sempre. Não é possível desfazer. Para confirmar, informe sua senha atual${form.mfaEnabled ? " e um código de autenticação" : ""}.`}
            confirmLabel="Excluir conta"
            variant="danger"
            isLoading={deleteUser.isPending}
            onConfirm={() => void submit()}
        >
            <Input
                label="Senha atual"
                type="password"
                revealable
                autoComplete="current-password"
                error={errors.password?.message}
                {...register("password")}
            />
            {form.mfaEnabled && (
                <Input
                    label="Código de autenticação"
                    helperText="Do aplicativo autenticador ou um código de backup."
                    autoComplete="one-time-code"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    error={errors.code?.message}
                    {...register("code")}
                />
            )}
            {deleteUser.error && (
                <p role="alert" className="text-status-danger text-sm">
                    Não foi possível excluir a conta: {extractErrorMessage(deleteUser.error)}
                </p>
            )}
        </ConfirmDialog>
    )
}
