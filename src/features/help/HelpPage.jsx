import { PageHeading } from '../../components/ui/PageHeading.jsx';
import '../../styles/customer-help-simple.css';
export function HelpPage() {
  return (
    <section className="customer-help-simple">
      <PageHeading title="Setup guide" />
      <ol>
        {[
          [
            'Buy a package',
            'Choose your network, server and data allowance in Packages. Pay with your available wallet balance, or enter a payment reference and upload a PNG, JPEG or PDF receipt (up to 5 MB).',
          ],
          [
            'Track your order',
            'Check My orders for payment review and activation status. Wallet purchases are approved automatically when your balance is sufficient. Bank transfers and mobile reloads require administrator approval.',
          ],
          [
            'Get your config',
            'After activation, open your Dashboard to find your package config. Copy the link or use its QR code to import it into your VPN app. Keep your config private.',
          ],
          [
            'Renew your package',
            'Select your package on the Dashboard and choose Renew subscription. Review the selected package and payment method before submitting. Your existing subscription is updated after the renewal payment is approved.',
          ],
        ].map(([title, text]) => (
          <li key={title}>
            <div>
              <h2>{title}</h2>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
