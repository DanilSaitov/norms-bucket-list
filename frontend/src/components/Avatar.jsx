import { photoUrl } from '../api';
import './Avatar.css';

function Avatar({ user }) {
  if (user.avatar) return <img className="avatar" src={photoUrl(user.avatar, 'thumb')} alt="" />;
  return <span className="avatar" aria-hidden="true">{user.first_name[0]}{user.last_name[0]}</span>;
}

export default Avatar;
