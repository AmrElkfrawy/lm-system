import { useState } from 'react'
import CodeStep from './CodeStep'
import EmailStep from './EmailStep'
import PasswordStep from './PasswordStep'

type Step =
  | { name: 'email'; email: string }
  | { name: 'code'; email: string }
  | { name: 'password'; resetToken: string }

function ForgotPassword() {
  const [step, setStep] = useState<Step>({ name: 'email', email: '' })

  if (step.name === 'password')
    return <PasswordStep resetToken={step.resetToken} />
  if (step.name === 'code')
    return (
      <CodeStep
        email={step.email}
        onBack={() => setStep({ name: 'email', email: step.email })}
        onVerified={(resetToken) => setStep({ name: 'password', resetToken })}
      />
    )
  return (
    <EmailStep
      email={step.email}
      onSent={(email) => setStep({ name: 'code', email })}
    />
  )
}

export default ForgotPassword
