import { Modal } from '@okjt/ui';
import { iconComponent } from '@/Ui/Icon';

/**
 * A large detail dialog with tabs: the kit's Modal (@okjt/ui), with the tabs
 * down the left on a large screen and along the top on a small one.
 *
 *   <InfoModal show title="Jane Doe" subtitle="Patient" onClose={…}
 *       tabs={[{ id: 'overview', label: 'Overview', icon: 'user', content: … }]} />
 */
export default function InfoModal({ show, onClose, title, subtitle, tabs = [] }) {
    return (
        <Modal
            open={!!show}
            onClose={onClose}
            title={title}
            description={subtitle}
            maxWidth="6xl"
            fixedHeight
            tabs={tabs.map((tab) => ({ ...tab, icon: tab.icon ? iconComponent(tab.icon) : undefined }))}
        />
    );
}
