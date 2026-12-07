/// <reference path="../../data/pb_data/types.d.ts" />
// (types générés par PocketBase au démarrage : autocomplétion dans VS Code)

/**
 * Migration initiale de Mon Garde-Manger.
 *
 * Une migration décrit le schéma de la base sous forme de code versionné dans Git.
 * PocketBase l'applique automatiquement au démarrage si elle n'a pas encore été
 * exécutée (la table interne `_migrations` garde la trace de celles déjà appliquées).
 *
 * - 1re fonction : « up », ce qu'on applique ;
 * - 2e fonction : « down », comment revenir en arrière (`pocketbase migrate down`).
 */

// Règle d'accès commune : seul un utilisateur connecté de la collection
// « users » peut agir. (Les super-administrateurs, eux, ignorent toujours les règles.)
// Le stock est partagé par toute la famille : pas de filtre par propriétaire.
const UTILISATEUR_CONNECTE = '@request.auth.id != "" && @request.auth.collectionName = "users"';

migrate(
	(app) => {
		// ─── products : le catalogue des produits connus ──────────────────────
		const products = new Collection({
			type: 'base',
			name: 'products',
			listRule: UTILISATEUR_CONNECTE,
			viewRule: UTILISATEUR_CONNECTE,
			createRule: UTILISATEUR_CONNECTE,
			updateRule: UTILISATEUR_CONNECTE,
			deleteRule: UTILISATEUR_CONNECTE,
			fields: [
				// Code-barres EAN/UPC (vide pour un produit saisi à la main).
				{ name: 'barcode', type: 'text', max: 32, pattern: '^[0-9]*$' },
				{ name: 'name', type: 'text', required: true, max: 200 },
				{ name: 'brand', type: 'text', max: 200 },
				{ name: 'image_url', type: 'url' },
				// Nutri-Score : une lettre de a à e, ou vide si inconnu.
				{ name: 'nutriscore', type: 'select', values: ['a', 'b', 'c', 'd', 'e'], maxSelect: 1 },
				// Contenance affichée sur l'emballage, ex. « 500 g ».
				{ name: 'quantity_label', type: 'text', max: 100 },
				{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
				{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
			],
			indexes: [
				// Unicité du code-barres SEULEMENT quand il est renseigné :
				// plusieurs produits saisis à la main peuvent avoir un code vide.
				"CREATE UNIQUE INDEX idx_products_barcode ON products (barcode) WHERE barcode != ''",
				// Accélère la recherche par nom.
				'CREATE INDEX idx_products_name ON products (name)'
			]
		});
		app.save(products);

		// ─── stock_items : ce qu'il y a réellement dans les placards ──────────
		const stockItems = new Collection({
			type: 'base',
			name: 'stock_items',
			listRule: UTILISATEUR_CONNECTE,
			viewRule: UTILISATEUR_CONNECTE,
			createRule: UTILISATEUR_CONNECTE,
			updateRule: UTILISATEUR_CONNECTE,
			deleteRule: UTILISATEUR_CONNECTE,
			fields: [
				{
					name: 'product',
					type: 'relation',
					required: true,
					collectionId: products.id,
					maxSelect: 1,
					// false : impossible de supprimer un produit encore présent dans le stock
					// (PocketBase refuse la suppression) ; on ne perd rien par accident.
					cascadeDelete: false
				},
				// Quantité restante : 0 ou plus, décimales autorisées (ex. 0,5 kg).
				{ name: 'quantity', type: 'number', min: 0 },
				// Unité libre : « pièce », « g », « kg », « ml », « l », « boîte »…
				{ name: 'unit', type: 'text', max: 30 },
				// Facultative : le sel ou le sucre n'ont pas de date de péremption.
				{ name: 'expiry_date', type: 'date' },
				{
					name: 'location',
					type: 'select',
					required: true,
					values: ['placard', 'frigo', 'congelateur', 'cave', 'autre'],
					maxSelect: 1
				},
				{ name: 'notes', type: 'text', max: 500 },
				{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
				{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
			],
			indexes: [
				// La liste principale est triée par date de péremption.
				'CREATE INDEX idx_stock_items_expiry ON stock_items (expiry_date)',
				'CREATE INDEX idx_stock_items_product ON stock_items (product)'
			]
		});
		app.save(stockItems);

		// ─── users : fermer l'inscription publique ────────────────────────────
		// createRule = null : seule l'administration peut créer des comptes.
		// Les règles par défaut de lecture (« chacun ne voit que son propre compte »)
		// sont conservées.
		const users = app.findCollectionByNameOrId('users');
		users.createRule = null;
		app.save(users);
	},
	(app) => {
		// Retour arrière : dans l'ordre inverse (stock_items dépend de products).
		app.delete(app.findCollectionByNameOrId('stock_items'));
		app.delete(app.findCollectionByNameOrId('products'));

		const users = app.findCollectionByNameOrId('users');
		users.createRule = ''; // valeur par défaut de PocketBase : inscription ouverte
		app.save(users);
	}
);
