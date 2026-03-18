import { Button } from '@heroui/button'
import notionLogo from '@/assets/notion-logo.svg'

type AuthState = {
  oauthLoading: boolean
}

type AuthActions = {
  oauthLogin: () => void
}

type AuthPanelProps = {
  state: AuthState
  actions: AuthActions
}

export function AuthPanel({ state, actions }: AuthPanelProps) {
  return (
    <div className="auth-panel">
      <div className="auth-actions">
        <Button
          className="btn-primary btn-primary--auth"
          onPress={actions.oauthLogin}
          isLoading={state.oauthLoading}
          spinnerPlacement="start"
          isDisabled={state.oauthLoading}
        >
          <span className="oauth-inline">
            <span>Sign in with</span>
            <img src={notionLogo} alt="" className="oauth-logo" />
          </span>
        </Button>
      </div>
    </div>
  )
}
