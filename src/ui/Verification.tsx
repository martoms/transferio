import { Check, X } from 'lucide-react'
import { useState } from 'react'
import { approve, disconnect, useSession } from '../pairing/session'
import { AutoAccept } from '../files/Picker'
import { Button } from './Button'

export const Verification = () => {
  const { host, typed, digits, approved, check } = useSession()
  const [pin, setPin] = useState('')
  const offline = location.hash === '#offline'
  const entering = typed && !host
  return (
    <>
      <h1>
        {host && !offline
          ? 'Confirm on your other device'
          : entering
            ? 'Enter the six digits'
            : 'Do the digits match?'}
      </h1>
      <p>
        {host && !offline
          ? typed
            ? 'If the security labels match, enter this PIN on your other device.'
            : 'If both screens show these digits, tap Codes match on the other device.'
          : entering
            ? 'Only enter the PIN if the security label matches the other screen.'
            : 'Only confirm if you see the same six digits on both screens.'}
      </p>
      <form
        className="panel compact"
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault()
          if ((!host || offline) && !approved) approve(entering ? pin : undefined)
        }}
      >
        {check && (
          <p>
            Security label <strong className="check-label">{check}</strong>
          </p>
        )}
        {typed && host && <strong>One-time PIN</strong>}
        {entering ? (
          <label>
            Verification digits
            <input
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
              autoComplete="off"
              value={pin}
              readOnly={approved}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </label>
        ) : (
          <span className="code" role="group" aria-label="Verification digits">
            {digits}
          </span>
        )}
        <AutoAccept />
        {(!host || offline) && (
          <Button type="submit" aria-disabled={approved}>
            <Check aria-hidden="true" />
            {approved ? 'Confirmed' : entering ? 'Connect' : 'Codes match'}
          </Button>
        )}
        <Button
          variant="quiet"
          type="button"
          onClick={() => disconnect('Pairing declined. Get a new invitation to try again.')}
        >
          <X aria-hidden="true" />
          {typed || host ? 'Cancel pairing' : 'They don’t match'}
        </Button>
      </form>
    </>
  )
}
