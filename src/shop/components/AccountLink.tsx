import { Link } from 'react-router';
import { useAuth } from '../../auth/context';
import { ROUTES } from '../data/content';
import { UserIcon } from '../icons';

/** The header's account button: the user's photo once signed in, the person icon otherwise. */
export default function AccountLink() {
  const { status, user } = useAuth();
  const signedIn = status === 'signed-in';

  return (
    <Link
      className={'icon-btn account-link' + (signedIn ? ' signed-in' : '')}
      to={ROUTES.account}
      aria-label={signedIn ? `Миний бүртгэл${user.displayName ? `: ${user.displayName}` : ''}` : 'Нэвтрэх'}
    >
      {signedIn && user.photoUrl ? (
        // Google profile photos refuse requests that carry a referrer.
        <img src={user.photoUrl} alt="" width={26} height={26} referrerPolicy="no-referrer" />
      ) : (
        <UserIcon />
      )}
    </Link>
  );
}
