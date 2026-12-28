import { Link } from 'react-router-dom';
import hero from '../assets/homepage/hero.webp';
import logo from '../assets/homepage/charlotteLogoWhite.png';
import './Landing.css';

function Landing() {
  return (
    <>
      <section className="landing-hero">
        <img
          className="landing-photo"
          src={hero}
          alt="Charlotte students cheering in the stands"
          fetchPriority="high"
        />
        <div className="landing-panel">
          <img className="landing-logo" src={logo} alt="" />
          <h1>Norm&apos;s Bucket List</h1>
          <p className="landing-tagline">The UNC Charlotte traditions checklist</p>
          <div className="landing-actions">
            <Link to="/login" className="button button-quiet">Log in</Link>
            <Link to="/signup" className="button">Sign up</Link>
          </div>
        </div>
      </section>

      <section className="landing-about">
        <h2>How it works</h2>
        <ul>
          <li>
            <strong>Find a tradition.</strong>
            The Charlotte traditions worth doing before you graduate, all in one list.
          </li>
          <li>
            <strong>Do it, take a photo.</strong>
            Log it with the photo and a note if you like, and it counts. Nobody has to sign off.
          </li>
          <li>
            <strong>Your photos stay yours.</strong>
            Only you can see what you log.
          </li>
          <li>
            <strong>Missing one?</strong>
            Suggest it and it goes to the people who run the list.
          </li>
        </ul>
      </section>
    </>
  );
}

export default Landing;
