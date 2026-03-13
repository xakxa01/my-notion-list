import notionLogo from '../../assets/notion-logo.svg'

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
        <button
          className="btn-primary btn-primary--auth"
          onClick={actions.oauthLogin}
          disabled={state.oauthLoading}
        >
          {state.oauthLoading ? (
            'Connecting...'
          ) : (
            <span className="oauth-inline">
              <span>Sign in with</span>
              <img src={notionLogo} alt="" className="oauth-logo" />
            </span>
          )}
        </button>
      </div>
    </div>
  )
}
